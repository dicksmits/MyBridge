import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  buildTdGoToTableUrl,
  callTournamentDirector,
  fetchOnlineTournamentDetail,
  fetchOnlineTournamentStatusFlags,
  mergeTournamentFlagsList,
  undoOnlineTableBid,
  undoOnlineTableCard,
  type OnlineTournamentDetail,
  type OnlineTournamentFlag,
} from '../src/network/onlineTournamentClient';
import { createInitialLiveTableState, type LiveTableState } from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { CallTdModal } from '../src/network/CallTdModal';

function makeTournamentTableState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  const base = createInitialLiveTableState();
  return {
    ...base,
    tableId: 'tour-481-T1',
    managedByTournament: true,
    boardNo: 3,
    phase: 'BIDDING',
    role: 'Z',
    dealer: 'N',
    turn: 'Z',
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

function makeOpenFlag(overrides: Partial<OnlineTournamentFlag> = {}): OnlineTournamentFlag {
  return {
    flagId: 'flag-1',
    tableId: 'tour-481-T1',
    boardNo: 3,
    reason: 'Verkeerd bod / misbieding',
    status: 'OPEN',
    ...overrides,
  };
}

function makeRunningDetail(flags: OnlineTournamentFlag[] = []): OnlineTournamentDetail {
  return {
    id: 'tour-481',
    title: 'Clubavond 481',
    date: '2027-01-01T19:30:00Z',
    format: 'MP',
    status: 'RUNNING',
    currentRound: 1,
    rounds: 3,
    boardsPerRound: 4,
    boardsCount: 12,
    tables: [
      {
        tableId: 'tour-481-T1',
        nsPair: 'Paar 1',
        ewPair: 'Paar 2',
        status: 'PLAYING',
        boardProgress: '3/4',
      },
    ],
    flags,
    registrations: [],
    admissionMode: 'open',
    approvedCount: 4,
    requiresJoinCode: false,
  };
}

describe('Sessie 481 — TD / arbiter roepen + ingrijpen aan toernooitafels', () => {
  it('roept callTournamentDirector met X-Participant-Token of X-TD-Token aan en valideert lege reden', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          flag: {
            flagId: 'flag-99',
            tableId: 'tour-481-T1',
            boardNo: 3,
            reason: 'Verzaking: Klaver 4 niet bekend',
            status: 'OPEN',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    await expect(
      callTournamentDirector(
        'tour-481',
        { tableId: 'tour-481-T1', reason: '   ' },
        { participantToken: 'ptk_abc' },
        { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
      )
    ).rejects.toThrow();

    const created = await callTournamentDirector(
      'tour-481',
      {
        tableId: 'tour-481-T1',
        boardNo: 3,
        reason: 'Verzaking',
        note: 'Klaver 4 niet bekend',
      },
      { participantToken: 'ptk_abc' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(created.flagId).toBe('flag-99');
    expect(created.status).toBe('OPEN');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://worker.example.test/tournaments/tour-481/td-call');
    expect(init?.method).toBe('POST');
    const headers = init?.headers as Record<string, string>;
    expect(headers['X-Participant-Token']).toBe('ptk_abc');
    const parsedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(parsedBody.tableId).toBe('tour-481-T1');
    expect(parsedBody.boardNo).toBe(3);
    expect(String(parsedBody.reason)).toContain('Verzaking');
    expect(String(parsedBody.reason)).toContain('Klaver 4 niet bekend');
    expect(parsedBody.note).toBe('Klaver 4 niet bekend');

    await callTournamentDirector(
      'tour-481',
      {
        tableId: 'tour-481-T1',
        boardNo: 3,
        reason: 'TD-notitie',
      },
      { tdToken: 'tdk_live_481' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [tdUrl, tdInit] = fetchMock.mock.calls[1];
    expect(String(tdUrl)).toBe('https://worker.example.test/tournaments/tour-481/flags');
    expect((tdInit?.headers as Record<string, string>)['X-TD-Token']).toBe('tdk_live_481');
  });

  it('stuurt undoOnlineTableBid en undoOnlineTableCard uitsluitend met X-TD-Token', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    await undoOnlineTableBid('tour-481', 'tour-481-T1', 'tdk_secret', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });
    await undoOnlineTableCard('tour-481', 'tour-481-T1', 'tdk_secret', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://worker.example.test/tournaments/tour-481/tables/tour-481-T1/undo-bid'
    );
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'https://worker.example.test/tournaments/tour-481/tables/tour-481-T1/undo-card'
    );
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_secret'
    );
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_secret'
    );
  });

  it('bouwt veilige Ga-naar-tafel URL met role=spec zonder tdk_-token in de URL', () => {
    const url = buildTdGoToTableUrl({
      baseUrl: 'https://app.mybridge.test/',
      serverUrl: 'https://worker.example.test',
      tournamentId: 'tour-481',
      tableId: 'tour-481-T1',
    });

    expect(url).toContain('#');
    expect(url).toContain('table=tour-481-T1');
    expect(url).toContain('tournament=tour-481');
    expect(url).toContain('role=spec');
    expect(url).not.toContain('tdk_');
    expect(url).not.toContain('?table=');
  });

  it('toont Roep TD / arbiter alleen aan toernooitafels en rendert de compacte oproepdialoog', () => {
    const casualState = makeTournamentTableState({
      managedByTournament: false,
      tableId: 'casual-1',
    });
    const casualHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#table=casual-1&token=ct_123',
          initialState: casualState,
          initialConnectionStatus: 'open',
        })
      )
    );
    expect(casualHtml).not.toContain('data-testid="live-call-td-btn"');
    expect(casualHtml).not.toContain('data-testid="live-td-arbiter-panel"');

    const tournamentHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#table=tour-481-T1&tournament=tour-481&token=tok_123',
          initialState: makeTournamentTableState(),
          initialConnectionStatus: 'open',
          initialOpenTdCall: makeOpenFlag(),
        })
      )
    );
    expect(tournamentHtml).toContain('data-testid="live-call-td-btn"');
    expect(tournamentHtml).toContain('data-testid="live-td-call-banner"');
    expect(tournamentHtml).toContain('TD is opgeroepen');
    expect(tournamentHtml).not.toContain('data-testid="live-td-arbiter-panel"');

    const modalHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(CallTdModal, {
          open: true,
          boardNo: 3,
          busy: false,
          error: null,
          onCancel: () => {},
          onSubmit: () => {},
        })
      )
    );
    expect(modalHtml).toContain('data-testid="live-call-td-modal"');
    expect(modalHtml).toContain('data-testid="live-call-td-reason-select"');
    expect(modalHtml).toContain('data-testid="live-call-td-note-input"');
    expect(modalHtml).toContain('data-testid="live-call-td-submit-btn"');
  });

  it('toont Arbiter-paneel alleen in tdk_-modus met correcte enabled/disabled-regels per fase', () => {
    const extractButtonDisabled = (html: string, testId: string): boolean => {
      const idx = html.indexOf(`data-testid="${testId}"`);
      expect(idx).toBeGreaterThan(-1);
      const start = html.lastIndexOf('<button', idx);
      const end = html.indexOf('>', idx);
      const tag = html.slice(start, end + 1);
      return /\bdisabled(?:=""|="disabled"|(?=\s|>))/i.test(tag);
    };

    const bidEmptyHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-481-T1&tournament=tour-481&role=spec',
          initialState: makeTournamentTableState({ phase: 'BIDDING', role: 'spec', auction: [] }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_live_481',
          onExit: () => {},
        })
      )
    );
    expect(bidEmptyHtml).toContain('data-testid="live-td-arbiter-panel"');
    expect(bidEmptyHtml).toContain('data-testid="live-exit-btn"');
    expect(bidEmptyHtml).not.toContain('data-testid="live-call-td-btn"');
    expect(bidEmptyHtml).not.toContain('data-testid="live-start-board-btn"');
    expect(extractButtonDisabled(bidEmptyHtml, 'live-td-undo-bid-btn')).toBe(true);
    expect(extractButtonDisabled(bidEmptyHtml, 'live-td-undo-card-btn')).toBe(true);
    expect(extractButtonDisabled(bidEmptyHtml, 'live-td-resolve-call-btn')).toBe(true);

    const bidWithCallHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-481-T1&tournament=tour-481&role=spec',
          initialState: makeTournamentTableState({
            phase: 'BIDDING',
            role: 'spec',
            auction: [{ seat: 'N', call: '1♥' }],
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_live_481',
          initialOpenTdCall: makeOpenFlag(),
        })
      )
    );
    expect(extractButtonDisabled(bidWithCallHtml, 'live-td-undo-bid-btn')).toBe(false);
    expect(extractButtonDisabled(bidWithCallHtml, 'live-td-undo-card-btn')).toBe(true);
    expect(extractButtonDisabled(bidWithCallHtml, 'live-td-resolve-call-btn')).toBe(false);

    const playEmptyHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-481-T1&tournament=tour-481&role=spec',
          initialState: makeTournamentTableState({
            phase: 'OPENING_LEAD',
            role: 'spec',
            auction: [{ seat: 'N', call: '1♥' }],
            trick: [],
            tricksWon: { NS: 0, EW: 0 },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_live_481',
        })
      )
    );
    expect(extractButtonDisabled(playEmptyHtml, 'live-td-undo-bid-btn')).toBe(true);
    expect(extractButtonDisabled(playEmptyHtml, 'live-td-undo-card-btn')).toBe(true);

    const playWithCardHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-481-T1&tournament=tour-481&role=spec',
          initialState: makeTournamentTableState({
            phase: 'PLAYING',
            role: 'spec',
            auction: [{ seat: 'N', call: '1♥' }],
            trick: [{ seat: 'O', card: 'HA' }],
            tricksWon: { NS: 0, EW: 0 },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_live_481',
        })
      )
    );
    expect(extractButtonDisabled(playWithCardHtml, 'live-td-undo-bid-btn')).toBe(true);
    expect(extractButtonDisabled(playWithCardHtml, 'live-td-undo-card-btn')).toBe(false);
  });

  it('toont openstaande oproepen in TD-overzicht met kort tafelnummer, bord, reden en Ga naar tafel-knop', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-481',
          tdToken: 'tdk_live_481',
          initialStep: 5,
          initialDetail: makeRunningDetail([
            makeOpenFlag({
              flagId: 'open-1',
              tableId: 'tour-481-T1',
              boardNo: 3,
              reason: 'Verzaking: Klaver 4',
              status: 'OPEN',
            }),
            makeOpenFlag({
              flagId: 'done-2',
              tableId: 'tour-481-T2',
              boardNo: 4,
              reason: 'Opgeloste melding',
              status: 'RESOLVED',
            }),
          ]),
        })
      )
    );

    expect(html).toContain('data-testid="td-open-calls-section"');
    expect(html).toContain('data-testid="td-open-call-row-open-1"');
    expect(html).toContain('data-testid="td-open-call-goto-btn-open-1"');
    expect(html).toContain('T1');
    expect(html).not.toContain('tour-481-T1</span>');
    expect(html).toContain('Verzaking: Klaver 4');
    expect(html).toContain('Ga naar tafel');
    expect(html).not.toContain('data-testid="td-open-call-row-done-2"');
  });

  it('normaliseert tdCalls, openTdCalls en geneste runtime.flags (incl. callId en resolved) uit GET /tournaments/:id', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          tournament: {
            id: 'tour-481',
            title: 'Clubavond 481',
            status: 'RUNNING',
            format: 'MP',
            rounds: 3,
            boardsPerRound: 4,
            admissionMode: 'open',
            approvedCount: 4,
          },
          runtime: {
            flags: [
              {
                flagId: 'flag-1',
                tableId: 'tour-481-T1',
                boardNo: 2,
                reason: 'Review flag',
                status: 'OPEN',
              },
            ],
            tdCalls: [
              {
                callId: 'call-7',
                tableId: 'tour-481-T2',
                boardNo: 5,
                reason: 'Verzaking',
                note: 'Ruiten niet bekend',
                status: 'open',
              },
              {
                callId: 'call-8',
                tableId: 'tour-481-T1',
                boardNo: 1,
                reason: 'Opgelost',
                resolved: true,
              },
            ],
          },
          openTdCalls: [
            {
              callId: 'call-7',
              tableId: 'tour-481-T2',
              boardNo: 5,
              reason: 'Verzaking',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineTournamentDetail('tour-481', {
      workerUrl: 'https://worker.example.test',
      tdToken: 'tdk_live_481',
      fetchImpl: fetchMock,
    });

    expect(detail.flags).toHaveLength(3);
    const ids = (detail.flags ?? []).map((f) => f.flagId);
    expect(ids).toEqual(['flag-1', 'call-7', 'call-8']);
    const call7 = detail.flags?.find((f) => f.flagId === 'call-7');
    expect(call7?.reason).toBe('Verzaking: Ruiten niet bekend');
    expect(call7?.status).toBe('OPEN');
    const call8 = detail.flags?.find((f) => f.flagId === 'call-8');
    expect(call8?.status).toBe('RESOLVED');
  });

  it('leest runtime.reviewFlags uit GET /tournaments/:id precies zoals de backend het teruggeeft', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tournament: {
            id: '9c146b99-d4b0-4e64-966a-a068c868a089',
            title: 'test-1-1-27-2',
            status: 'RUNNING',
            format: 'MP',
            rounds: 3,
            boardsPerRound: 4,
            admissionMode: 'open',
            approvedCount: 4,
          },
          runtime: {
            currentRound: 1,
            pausedAll: false,
            reviewFlags: [
              {
                tableId: '9c146b99-d4b0-4e64-966a-a068c868a089-T1',
                round: 1,
                reason: 'Other reason: niemand hier',
              },
              {
                tableId: '9c146b99-d4b0-4e64-966a-a068c868a089-T1',
                round: 1,
                reason: 'Other reason: kom hier',
              },
            ],
            updatedAt: 1798815219378,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineTournamentDetail('9c146b99-d4b0-4e64-966a-a068c868a089', {
      workerUrl: 'https://worker.example.test',
      tdToken: 'tdk_live_481',
      fetchImpl: fetchMock,
    });

    expect(detail.flags).toHaveLength(2);
    expect(detail.flags?.[0].reason).toBe('Other reason: niemand hier');
    expect(detail.flags?.[0].status).toBe('OPEN');
    expect(detail.flags?.[1].reason).toBe('Other reason: kom hier');
    expect(detail.flags?.[1].status).toBe('OPEN');
  });

  it('toont openstaande oproepen als badge en banner op alle stappen van het TD-paneel', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-481',
          tdToken: 'tdk_live_481',
          initialStep: 1,
          initialDetail: makeRunningDetail([
            makeOpenFlag({
              flagId: 'open-step1',
              tableId: 'tour-481-T2',
              boardNo: 6,
              reason: 'Langzaam spel',
              status: 'OPEN',
            }),
          ]),
        })
      )
    );

    expect(html).toContain('data-testid="td-open-calls-badge"');
    expect(html).toContain('data-testid="td-open-calls-banner"');
    expect(html).toContain('T2');
    expect(html).toContain('Langzaam spel');
  });

  it('haalt TD-oproepen en flags ook op uit GET /tournaments/:id/status (incl. message/table/boardNumber/ontbrekende id)', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      expect(String(url)).toBe('https://worker.example.test/tournaments/tour-481/status');
      return new Response(
        JSON.stringify({
          status: 'RUNNING',
          flags: [
            {
              table: 'tour-481-T1',
              boardNumber: 4,
              message: 'Speler roept arbiter',
              createdAt: '2027-01-01T14:00:00Z',
            },
          ],
          tdCalls: [
            {
              callId: 'call-status-1',
              tableId: 'tour-481-T2',
              board: 7,
              reason: 'Verkeerde uitleg',
              status: 'open',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    const fromStatus = await fetchOnlineTournamentStatusFlags('tour-481', 'tdk_live_481', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_live_481'
    );
    expect(fromStatus).toHaveLength(2);
    expect(fromStatus[0].tableId).toBe('tour-481-T1');
    expect(fromStatus[0].boardNo).toBe(4);
    expect(fromStatus[0].reason).toBe('Speler roept arbiter');
    expect(fromStatus[0].flagId).toBeTruthy();
    expect(fromStatus[1].flagId).toBe('call-status-1');
    expect(fromStatus[1].boardNo).toBe(7);

    const merged = mergeTournamentFlagsList(
      [makeOpenFlag({ flagId: 'call-status-1', reason: 'Verkeerde uitleg' })],
      fromStatus
    );
    expect(merged).toHaveLength(2);
  });

  it('heeft volledige NL/EN/FR-pariteit voor alle nieuwe TD-oproep- en arbitersleutels', () => {
    const liveKeys = [
      'roepTdKnop',
      'roepTdModalTitel',
      'roepTdRedenLabel',
      'roepTdOpmerkingLabel',
      'roepTdOpmerkingPlaceholder',
      'roepTdVersturenKnop',
      'roepTdAnnulerenKnop',
      'roepTdFoutAlgemeen',
      'roepTdRedenWrongBid',
      'roepTdRedenRevoke',
      'roepTdRedenMisexplanation',
      'roepTdRedenSlowPlay',
      'roepTdRedenConnection',
      'roepTdRedenOther',
      'tdOpgeroepenBanner',
      'arbiterPaneelTitel',
      'arbiterBodTerugnemenKnop',
      'arbiterKaartTerugnemenKnop',
      'arbiterOproepAfhandelenKnop',
      'arbiterActieGeslaagd',
      'arbiterActieFout',
    ] as const;

    const onlineKeys = ['openOproepenTitel', 'gaNaarTafelKnop'] as const;

    for (const k of liveKeys) {
      expect(nlVertalingen.liveTable?.[k]).toBeTruthy();
      expect(enVertalingen.liveTable?.[k]).toBeTruthy();
      expect(frVertalingen.liveTable?.[k]).toBeTruthy();
    }
    for (const k of onlineKeys) {
      expect(nlVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
