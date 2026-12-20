import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  createInitialLiveTableState,
  applyLiveServerMessage,
  canPlayDummyCards,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

describe('Sessie 418 — Open dummy besturen door de leider (N -> Z)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. bepaalt dummySeat op dummy_shown vanuit payload.dummySeat of valt terug op partner van declarer', () => {
    let state = createInitialLiveTableState('t-418');
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 1,
      phase: 'OPENING_LEAD',
      dealer: 'N',
      declarer: 'N',
      dummySeat: null,
      turn: 'O',
      auction: [{ seat: 'N', call: '3SA' }],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠A', '♠H'],
    });

    // dummy_shown zonder dummySeat -> fallback op partner van N (= Z)
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { cards: ['♥A', '♥2'] },
    });
    expect(state.dummySeat).toBe('Z');
    expect(state.dummy).toEqual(['♥A', '♥2']);

    // Uitkomst door O -> phase PLAYING, nextTurn Z (dummy)
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'O', card: '♣4', phase: 'PLAYING', nextTurn: 'Z' },
    });
    expect(state.phase).toBe('PLAYING');
    expect(state.turn).toBe('Z');

    // Expliciete dummySeat in payload heeft voorrang op fallback
    let eastDeclarer = createInitialLiveTableState('t-418-ow');
    eastDeclarer = applyLiveServerMessage(eastDeclarer, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { declarer: 'O', dummySeat: 'W', dummy: ['♦A'] },
    });
    expect(eastDeclarer.dummySeat).toBe('W');
    expect(eastDeclarer.dummy).toEqual(['♦A']);
  });

  it('2. maakt dummy-kaarten klikbaar voor leider (role="N") en uitgeschakeld voor West (role="W") bij declarer="N", dummySeat="Z", turn="Z", phase="PLAYING"', () => {
    const baseState = {
      ...createInitialLiveTableState('t-418-play'),
      boardNo: 1,
      phase: 'PLAYING' as const,
      declarer: 'N' as const,
      dummySeat: 'Z' as const,
      turn: 'Z' as const,
      hand: ['♠A'],
      dummy: ['♥A', '♣2'],
    };

    const northState = { ...baseState, role: 'N' as const };
    const westState = { ...baseState, role: 'W' as const };

    expect(canPlayDummyCards(northState)).toBe(true);
    expect(canPlayDummyCards(westState)).toBe(false);

    // Ook in OPENING_LEAD mag leider dummy spelen als dummy aan de beurt is
    expect(canPlayDummyCards({ ...northState, phase: 'OPENING_LEAD' })).toBe(true);

    const northHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={northState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(northHtml).toContain('data-testid="live-dummy-card-♥A"');
    expect(northHtml).not.toMatch(/data-testid="live-dummy-card-♥A"[^>]*disabled=""/);

    const westHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={westState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(westHtml).toMatch(/data-testid="live-dummy-card-♥A"[^>]*disabled=""/);
  });
});
