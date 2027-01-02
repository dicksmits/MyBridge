import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  createInitialLiveTableState,
  applyLiveServerMessage,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

describe('Sessie 417 — Beurtoverdracht via payload.nextTurn bij live protocol v1 events', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. werkt turn, phase en declarer bij op bid_made met nextTurn: "O" en activeert de biedbox voor Oost', () => {
    let state = createInitialLiveTableState('t-417');
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'welcome',
      tableId: 't-417',
      role: 'O',
      phase: 'BIDDING',
      seats: [
        { seat: 'N', connected: true, name: 'Noord', isRobot: false },
        { seat: 'O', connected: true, name: 'Oost', isRobot: false },
        { seat: 'Z', connected: false, name: 'Zuid', isRobot: true },
        { seat: 'W', connected: false, name: 'West', isRobot: true },
      ],
    });
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 14,
      type: 'snapshot',
      boardNo: 1,
      phase: 'BIDDING',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: 'N',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠H', '♥A', '♦2', '♣V'],
    });
    expect(state.turn).toBe('N');

    // Exact server-event uit de debug-log
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 15,
      type: 'event',
      eventType: 'bid_made',
      payload: {
        seat: 'N',
        call: '1SA',
        alert: false,
        phase: 'BIDDING',
        declarer: null,
        nextTurn: 'O',
      },
    });
    expect(state.turn).toBe('O');
    expect(state.phase).toBe('BIDDING');
    expect(state.declarer).toBeNull();
    expect(state.auction).toEqual([{ seat: 'N', call: '1SA', alert: false }]);

    // In de UI voor Oost mogen biedknoppen niet meer disabled zijn
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-bid-Pas"');
    expect(html).not.toMatch(/data-testid="live-bid-Pas"[^>]*disabled=""/);
    expect(html).not.toMatch(/data-testid="live-bid-2♣"[^>]*disabled=""/);
  });

  it('2. ondersteunt payload.nextTurn (met fallback op payload.turn) bij alle overige live events', () => {
    let state = createInitialLiveTableState('t-417-all');

    // board_started met nextTurn
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 2, dealer: 'O', nextTurn: 'O', phase: 'BIDDING' },
    });
    expect(state.turn).toBe('O');

    // bid_made fallback op payload.turn wanneer nextTurn ontbreekt
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'O', call: 'Pas', turn: 'Z' },
    });
    expect(state.turn).toBe('Z');

    // dummy_shown met nextTurn
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { declarer: 'Z', dummySeat: 'N', dummy: ['♠A'], phase: 'PLAYING', nextTurn: 'N' },
    });
    expect(state.turn).toBe('N');
    expect(state.dummySeat).toBe('N');
    expect(state.phase).toBe('PLAYING');

    // card_played met nextTurn
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'N', card: '♠A', nextTurn: 'O' },
    });
    expect(state.turn).toBe('O');

    // trick_won met nextTurn (vóór turn/winner fallback)
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'trick_won',
      payload: { winner: 'N', nextTurn: 'Z', tricksWon: { NS: 1, EW: 0 } },
    });
    expect(state.turn).toBe('Z');
    expect(state.tricksWon).toEqual({ NS: 1, EW: 0 });

    // trick_won fallback op winner wanneer nextTurn en turn ontbreken
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 6,
      type: 'event',
      eventType: 'trick_won',
      payload: { winner: 'W', tricksWon: { NS: 1, EW: 1 } },
    });
    expect(state.turn).toBe('W');

    // board_finished zet turn op null en phase op BOARD_FINISHED
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 7,
      type: 'event',
      eventType: 'board_finished',
      payload: { tricksWon: { NS: 9, EW: 4 }, score: 400 },
    });
    expect(state.turn).toBeNull();
    expect(state.phase).toBe('BOARD_FINISHED');
  });
});
