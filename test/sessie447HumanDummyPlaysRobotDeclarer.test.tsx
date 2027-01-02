import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  canPlayDeclarerHandCards,
  canPlayOwnHandCards,
  createInitialLiveTableState,
  findLiveAutoSingletonCard,
  getPlayActingSeat,
  isHumanDummyForRobotDeclarer,
  type LiveTableState,
} from '../src/network/liveTableState';
import { resolveNetworkRobotTurn } from '../src/network/networkRobotExecutor';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

function buildRobotDeclarerState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  return {
    ...createInitialLiveTableState('t-447'),
    role: 'N',
    phase: 'PLAYING',
    dealer: 'Z',
    declarer: 'Z',
    dummySeat: 'N',
    turn: 'Z',
    trick: [{ seat: 'O', card: '♠9' }],
    hand: ['♠H', '♥4'],
    dummy: ['♠H', '♥4'],
    declarerHand: ['♠A', '♥2'],
    seats: [
      { seat: 'N', connected: true, isRobot: false, name: 'Noord' },
      { seat: 'O', connected: true, isRobot: false, name: 'Oost' },
      { seat: 'Z', connected: false, isRobot: true, name: 'Bot Z' },
      { seat: 'W', connected: false, isRobot: true, name: 'Bot W' },
    ],
    robotMeta: { executors: { Z: 'N', W: 'N' }, epoch: 12 },
    executorHands: {
      Z: ['♠A', '♥2'],
      W: ['♠5', '♥7'],
    },
    ...overrides,
  };
}

describe('Sessie 447 — Menselijke dummy (N) speelt beide handen wanneer bot (Z) leider is', () => {
  it('1. schakelt bot-driver en auto-singleton uit voor zowel declarer (Z) als dummy (N), maar niet voor verdediger-bot (W)', () => {
    const zTurnState = buildRobotDeclarerState({ turn: 'Z' });
    expect(isHumanDummyForRobotDeclarer(zTurnState)).toBe(true);
    expect(resolveNetworkRobotTurn(zTurnState)).toBeNull();
    expect(findLiveAutoSingletonCard(zTurnState, true)).toBeNull();

    const nTurnState = buildRobotDeclarerState({ turn: 'N' });
    expect(isHumanDummyForRobotDeclarer(nTurnState)).toBe(true);
    expect(resolveNetworkRobotTurn(nTurnState)).toBeNull();
    expect(findLiveAutoSingletonCard(nTurnState, true)).toBeNull();

    // Verdediger-bot W wordt niet geblokkeerd
    const wTurnState = buildRobotDeclarerState({ turn: 'W' });
    const wTurn = resolveNetworkRobotTurn(wTurnState);
    expect(wTurn).not.toBeNull();
    expect(wTurn?.robotSeat).toBe('W');

    // Menselijke leider + menselijke dummy behouden bestaand gedrag
    const humanDeclarerState = buildRobotDeclarerState({
      turn: 'N',
      seats: buildRobotDeclarerState().seats.map((s) =>
        s.seat === 'Z' ? { ...s, isRobot: false, connected: true } : s
      ),
    });
    expect(isHumanDummyForRobotDeclarer(humanDeclarerState)).toBe(false);
    expect(canPlayOwnHandCards(humanDeclarerState)).toBe(false);
    expect(canPlayDeclarerHandCards(humanDeclarerState)).toBe(false);
  });

  it('2. maakt kaarten van declarer (Z) en dummy (N) handmatig klikbaar voor menselijke speler N met juiste actingSeat', () => {
    const zTurnState = buildRobotDeclarerState({ turn: 'Z' });
    expect(canPlayDeclarerHandCards(zTurnState)).toBe(true);
    expect(canPlayOwnHandCards(zTurnState)).toBe(false);
    expect(getPlayActingSeat(zTurnState, 'declarer')).toBe('Z');
    expect(getPlayActingSeat(zTurnState, 'own')).toBeUndefined();

    const zHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={zTurnState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(zHtml).toContain('data-testid="live-declarer-card-♠A"');
    expect(zHtml).not.toMatch(/data-testid="live-declarer-card-♠A"[^>]*disabled=""/);
    expect(zHtml).toMatch(/data-testid="live-own-card-♠H"[^>]*disabled=""/);

    const nTurnState = buildRobotDeclarerState({ turn: 'N' });
    expect(canPlayOwnHandCards(nTurnState)).toBe(true);
    expect(canPlayDeclarerHandCards(nTurnState)).toBe(false);

    const nHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={nTurnState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(nHtml).toContain('data-testid="live-own-card-♠H"');
    expect(nHtml).not.toMatch(/data-testid="live-own-card-♠H"[^>]*disabled=""/);
    expect(nHtml).toMatch(/data-testid="live-declarer-card-♠A"[^>]*disabled=""/);
  });

  it('3. behoudt bied-executor voor robot Z tijdens BIDDING (declarer is dan nog null)', () => {
    const biddingState = buildRobotDeclarerState({
      phase: 'BIDDING',
      declarer: null,
      dummySeat: null,
      turn: 'Z',
      trick: [],
      dummy: null,
      declarerHand: null,
    });
    expect(isHumanDummyForRobotDeclarer(biddingState)).toBe(false);
    const turn = resolveNetworkRobotTurn(biddingState);
    expect(turn).not.toBeNull();
    expect(turn?.robotSeat).toBe('Z');
    expect(turn?.action).toBe('bid');
  });
});
