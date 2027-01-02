import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  applyLiveServerMessage,
  canPlayDummyCards,
  createInitialLiveTableState,
  getPlayActingSeat,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

describe('Sessie 439 vervolg — Leider Z klikt dummy N aan na uitkomst bot W', () => {
  it('leidt dummySeat af van declarer op snapshot en bid_made zodat Z dummy N kan aanklikken', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState('t-439-dummy'),
      role: 'Z',
      seats: [
        { seat: 'N' as const, connected: true, name: 'Noord', isRobot: false },
        { seat: 'O' as const, connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z' as const, connected: true, name: 'Zuid', isRobot: false },
        { seat: 'W' as const, connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'Z' as const, W: 'N' as const }, epoch: 1 },
    };

    // Snapshot tijdens PLAYING met contract voor Z, dummy open, maar dummySeat null uit backend
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 10,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'Z',
      dummySeat: null,
      turn: 'N',
      auction: [{ seat: 'Z', call: '2♠' }],
      trick: [{ seat: 'W', card: '♣4' }],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠A', '♠H'],
      dummy: ['♠4', '♥A'],
    });
    expect(state.dummySeat).toBe('N');
    expect(canPlayDummyCards(state)).toBe(true);

    // bid_made dat veiling sluit met OPENING_LEAD en declarer Z zonder expliciet dummySeat
    let auctionEnd: LiveTableState = {
      ...createInitialLiveTableState('t-439-bidend'),
      role: 'Z',
    };
    auctionEnd = applyLiveServerMessage(auctionEnd, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'W', call: 'Pas', phase: 'OPENING_LEAD', declarer: 'Z', nextTurn: 'W' },
    });
    expect(auctionEnd.dummySeat).toBe('N');

    // UI render voor leider Z: dummy N kaarten zijn klikbaar (niet disabled) en bot-hand is verborgen
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...state, executorHands: { O: ['♦A', '♦H'] } }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-dummy-card-♠4"');
    expect(html).not.toMatch(/data-testid="live-dummy-card-♠4"[^>]*disabled=""/);
    expect(html).not.toContain('data-testid="live-executor-hand"');
  });

  it('stuurt actingSeat=dummySeat mee wanneer leider Z een kaart uit de open dummy N speelt (trace 22:22:17)', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState('78bbc5fa-4acb-4b90-89e3-43a00b5f3a03'),
      role: 'Z',
      seats: [
        { seat: 'N', connected: true, name: 'NNrrDD', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'ZZDD', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N', W: 'Z' }, epoch: 2 },
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 11,
      type: 'event',
      eventType: 'bid_made',
      payload: {
        seat: 'O',
        call: 'Pas',
        alert: false,
        phase: 'OPENING_LEAD',
        declarer: 'Z',
        nextTurn: 'W',
      },
    });
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 12,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'W', card: '♠10', trickLen: 1, nextTurn: 'N', phase: 'PLAYING' },
    });
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 13,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { dummySeat: 'N', cards: ['♠6', '♥2', '♠7', '♠9', '♠5'] },
    });

    expect(canPlayDummyCards(state)).toBe(true);
    expect(getPlayActingSeat(state, 'dummy')).toBe('N');
    expect(getPlayActingSeat(state, 'own')).toBeUndefined();
    expect(getPlayActingSeat({ ...state, dummySeat: null }, 'dummy')).toBe('N');
  });
});
