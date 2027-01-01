import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { sendOnlineTableTdChat } from '../src/network/onlineTournamentClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

function makeTournamentTableState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  const base = createInitialLiveTableState('tour-484-T1');
  return {
    ...base,
    tableId: 'tour-484-T1',
    managedByTournament: true,
    boardNo: 4,
    phase: 'PLAYING',
    role: 'Z',
    dealer: 'N',
    turn: 'Z',
    auction: [{ seat: 'N', call: '1SA' }],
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

describe('Sessie 484 — TD-chat op toernooitafels tijdens actieve TD-oproep (Optie 1)', () => {
  it('stuurt sendOnlineTableTdChat naar POST /tables/:tableId/td-chat met X-TD-Token', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          message: {
            id: 'msg-td-1',
            seat: 'TD',
            name: 'Jan (TD)',
            text: 'Ik kijk even mee naar het bod.',
            ts: 1700000000000,
          },
          seq: 21,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await sendOnlineTableTdChat(
      'tour-484',
      'T1',
      'tdk_484',
      '  Ik kijk even mee naar het bod.  ',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(res.message.seat).toBe('TD');
    expect(res.message.name).toBe('Jan (TD)');
    expect(res.seq).toBe(21);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://worker.example.test/tables/tour-484-T1/td-chat');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['X-TD-Token']).toBe('tdk_484');
    expect(JSON.parse(String(init?.body))).toEqual({
      text: 'Ik kijk even mee naar het bod.',
    });
  });

  it('bewaart chatberichten met seat "TD" uit snapshot en chat_message event', () => {
    const initial = createInitialLiveTableState('tour-484-T1');
    const afterSnap = applyLiveServerMessage(initial, {
      v: 1,
      seq: 10,
      type: 'snapshot',
      boardNo: 4,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      chat: [
        { id: 'c1', seat: 'Z', name: 'Clara', text: 'Er ging iets mis', ts: 1000 },
        { id: 'c2', seat: 'TD', name: 'Jan (TD)', text: 'Ik zie het', ts: 2000 },
      ],
    });
    expect(afterSnap.chat).toHaveLength(2);
    expect(afterSnap.chat?.[1].seat).toBe('TD');
    expect(afterSnap.chat?.[1].name).toBe('Jan (TD)');

    const afterEvent = applyLiveServerMessage(afterSnap, {
      v: 1,
      seq: 11,
      type: 'event',
      eventType: 'chat_message',
      payload: {
        id: 'c3',
        seat: 'TD',
        name: 'Jan (TD)',
        text: 'We nemen het bod terug',
        ts: 3000,
      },
    });
    expect(afterEvent.chat).toHaveLength(3);
    expect(afterEvent.chat?.[2].seat).toBe('TD');
  });

  it('verbergt chat zonder actieve TD-oproep en opent chat met invoer tijdens actieve oproep (speler & TD)', () => {
    const closedHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-484-T1&tournament=tour-484&token=tok_z',
          initialState: makeTournamentTableState({ role: 'Z', tdCall: null, chat: [] }),
          initialConnectionStatus: 'open',
        })
      )
    );
    expect(closedHtml).not.toContain('data-testid="live-chat-toggle-btn"');

    const activeCall = {
      id: 'call-484',
      reason: 'Verzaking',
      seat: 'Z' as const,
      board: 4,
      round: 1,
      createdAt: 1000,
      status: 'ACTIVE' as const,
    };

    const playerActiveHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-484-T1&tournament=tour-484&token=tok_z',
          initialState: makeTournamentTableState({
            role: 'Z',
            tdCall: activeCall,
            chat: [{ id: 'c-td', seat: 'TD', name: 'Jan (TD)', text: 'Wat gebeurde er?', ts: 2000 }],
          }),
          initialConnectionStatus: 'open',
          initialChatOpen: true,
        })
      )
    );
    expect(playerActiveHtml).toContain('data-testid="live-chat-toggle-btn"');
    expect(playerActiveHtml).toContain('data-testid="live-chat-input"');
    expect(playerActiveHtml).toContain('data-testid="live-chat-message-c-td"');
    expect(playerActiveHtml).toContain('>TD<');

    const tdActiveHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-484-T1&tournament=tour-484&role=spec',
          initialState: makeTournamentTableState({ role: 'spec', tdCall: activeCall }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_484',
          initialChatOpen: true,
        })
      )
    );
    expect(tdActiveHtml).toContain('data-testid="live-chat-input"');

    const spectatorActiveHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-484-T1&tournament=tour-484&role=spec',
          initialState: makeTournamentTableState({ role: 'spec', tdCall: activeCall }),
          initialConnectionStatus: 'open',
          initialChatOpen: true,
        })
      )
    );
    expect(spectatorActiveHtml).toContain('data-testid="live-chat-readonly-notice"');
    expect(spectatorActiveHtml).not.toContain('data-testid="live-chat-input"');
  });

  it('toont chathistorie read-only nadat een TD-oproep is afgehandeld', () => {
    const resolvedHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-484-T1&tournament=tour-484&token=tok_z',
          initialState: makeTournamentTableState({
            role: 'Z',
            tdCall: null,
            chat: [{ id: 'c-old', seat: 'TD', name: 'Jan (TD)', text: 'Afgehandeld', ts: 2000 }],
          }),
          initialConnectionStatus: 'open',
          initialChatOpen: true,
        })
      )
    );
    expect(resolvedHtml).toContain('data-testid="live-chat-message-c-old"');
    expect(resolvedHtml).toContain('data-testid="live-chat-readonly-notice"');
    expect(resolvedHtml).not.toContain('data-testid="live-chat-input"');
  });
});
