import { describe, expect, it } from 'vitest';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import {
  computeNetworkRobotPlay,
  resolveNetworkRobotTurn,
} from '../src/network/networkRobotExecutor';

describe('Sessie 448 — Bot-leider (W) speelt dummy-hand (O) na uitkomst van mens (N)', () => {
  function buildOpeningLeadState(overrides: Partial<LiveTableState> = {}): LiveTableState {
    return {
      ...createInitialLiveTableState('t-448-dummy'),
      role: 'N',
      boardNo: 2,
      phase: 'OPENING_LEAD',
      dealer: 'W',
      declarer: 'W',
      dummySeat: 'O',
      turn: 'N',
      vulnerable: 'none',
      auction: [
        { seat: 'W', call: '1SA' },
        { seat: 'N', call: 'Pas' },
        { seat: 'O', call: 'Pas' },
        { seat: 'Z', call: 'Pas' },
      ],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣10', '♣3', '♠9'],
      dummy: null,
      seats: [
        { seat: 'N', connected: true, name: 'Noord', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Zuid', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { W: 'N' }, epoch: 6 },
      executorHands: {
        W: ['♠A', '♥H', '♣A'],
      },
      ...overrides,
    };
  }

  it('laat mens (N) als executor van bot-leider (W) direct de dummy-hand (O) spelen met actingSeat: "O" na uitkomst met ♣10', async () => {
    let state = buildOpeningLeadState();

    // Mens N komt uit met ♣10 -> beurt naar dummy O in PLAYING
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 20,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'N', card: '♣10', trickLen: 1, nextTurn: 'O', phase: 'PLAYING' },
    });

    // Dummy O wordt opengelegd (O staat bewust NIET in robotMeta.executors)
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 21,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { dummySeat: 'O', cards: ['♠H', '♣V', '♣2'] },
    });

    expect(state.phase).toBe('PLAYING');
    expect(state.declarer).toBe('W');
    expect(state.dummySeat).toBe('O');
    expect(state.turn).toBe('O');
    expect(state.robotMeta).toEqual({ executors: { W: 'N' }, epoch: 6 });

    const robotTurn = resolveNetworkRobotTurn(state);
    expect(robotTurn).not.toBeNull();
    expect(robotTurn?.robotSeat).toBe('O');
    expect(robotTurn?.action).toBe('play');
    expect(robotTurn?.hand).toEqual(['♠H', '♣V', '♣2']);

    const chosen = await computeNetworkRobotPlay(state, robotTurn!.robotSeat, robotTurn!.hand);
    expect(['♣V', '♣2']).toContain(chosen);
  });

  it('gebruikt declarer als executor-bron en blokkeert als iemand anders executor van bot-leider is of leider menselijk is', () => {
    const baseAfterLead = buildOpeningLeadState({
      phase: 'PLAYING',
      turn: 'O',
      trick: [{ seat: 'N', card: '♣10' }],
      dummy: ['♠H', '♣V', '♣2'],
    });

    // Andere speler (Z) is executor van bot-leider W -> N speelt dummy O niet (ook niet als O per ongeluk onder N staat)
    expect(
      resolveNetworkRobotTurn({
        ...baseAfterLead,
        robotMeta: { executors: { W: 'Z', O: 'N' }, epoch: 6 },
      })
    ).toBeNull();

    // Leider W is menselijk -> N speelt dummy O niet
    expect(
      resolveNetworkRobotTurn({
        ...baseAfterLead,
        seats: baseAfterLead.seats.map((s) =>
          s.seat === 'W' ? { ...s, isRobot: false, connected: true } : s
        ),
      })
    ).toBeNull();

    // Zonder open dummy-kaarten of executorHand -> wacht tot dummy binnenkomt
    expect(
      resolveNetworkRobotTurn({
        ...baseAfterLead,
        dummy: null,
        executorHands: { W: ['♠A', '♥H', '♣A'] },
      })
    ).toBeNull();
  });
});
