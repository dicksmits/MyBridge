import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import {
  buildRobotActionKey,
  buildRobotExecutorKey,
  computeNetworkRobotBid,
  resolveNetworkRobotTurn,
} from '../src/network/networkRobotExecutor';

const SOUTH_HAND = [
  '♠A', '♠H', '♠V', '♠9', '♠4',
  '♥A', '♥8', '♥3',
  '♦H', '♦7', '♦2',
  '♣V', '♣5',
];

const EAST_HAND = [
  '♠8', '♠5', '♠2',
  '♥H', '♥V', '♥7', '♥4',
  '♦A', '♦9', '♦5',
  '♣9', '♣6', '♣3',
];

const WEST_HAND = [
  '♠B', '♠7', '♠3',
  '♥B', '♥9', '♥6', '♥2',
  '♦V', '♦8', '♦4',
  '♣A', '♣8', '♣2',
];

describe('Sessie 446 bugfix — Bot (Z) start opnieuw met bieden na /release van O (hogere robotMeta.epoch + snapshot)', () => {
  it('1. executorKey verandert wanneer robotMeta.epoch oploopt bij ongewijzigde (boardNo: 3, auction: [], turn: Z)', () => {
    const beforeRelease: LiveTableState = {
      ...createInitialLiveTableState('t-446-release'),
      role: 'N',
      boardNo: 3,
      phase: 'BIDDING',
      dealer: 'Z',
      turn: 'Z',
      auction: [],
      seats: [
        { seat: 'N', connected: true, isRobot: false, name: 'Noord' },
        { seat: 'O', connected: false, isRobot: false, name: 'Oost' },
        { seat: 'Z', connected: false, isRobot: true, name: 'Bot Z' },
        { seat: 'W', connected: false, isRobot: true, name: 'Bot W' },
      ],
      robotMeta: { executors: { Z: 'N', W: 'N' }, epoch: 10 },
      executorHands: { Z: SOUTH_HAND, W: WEST_HAND },
    };

    const beforeTurn = resolveNetworkRobotTurn(beforeRelease);
    expect(beforeTurn).not.toBeNull();
    expect(beforeTurn?.actionKey).toBe('3:BIDDING:Z:0:0:0');
    expect(buildRobotActionKey(beforeRelease)).toBe('3:BIDDING:Z:0:0:0');
    const beforeKey = buildRobotExecutorKey(beforeRelease);
    expect(beforeKey).toBe('3:BIDDING:Z:0:0:0:e10');

    // Simuleer /release van O: seat_changed + snapshot#162 met epoch 11 en ongewijzigde turn/board/auction
    let afterRelease = applyLiveServerMessage(beforeRelease, {
      v: 1,
      seq: 161,
      type: 'event',
      eventType: 'seat_changed',
      payload: {
        seat: 'O',
        isRobot: true,
        connected: false,
        name: 'Bot O',
        robotMeta: { executors: { O: 'N', Z: 'N', W: 'N' }, epoch: 11 },
      },
    });
    afterRelease = applyLiveServerMessage(afterRelease, {
      v: 1,
      seq: 162,
      type: 'snapshot',
      boardNo: 3,
      phase: 'BIDDING',
      dealer: 'Z',
      declarer: null,
      dummySeat: null,
      turn: 'Z',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      seats: [
        { seat: 'N', connected: true, isRobot: false, name: 'Noord' },
        { seat: 'O', connected: false, isRobot: true, name: 'Bot O' },
        { seat: 'Z', connected: false, isRobot: true, name: 'Bot Z' },
        { seat: 'W', connected: false, isRobot: true, name: 'Bot W' },
      ],
      robotMeta: { executors: { O: 'N', Z: 'N', W: 'N' }, epoch: 11 },
      executorHands: { O: EAST_HAND, Z: SOUTH_HAND, W: WEST_HAND },
    });

    const afterTurn = resolveNetworkRobotTurn(afterRelease);
    expect(afterTurn).not.toBeNull();
    expect(afterTurn?.robotSeat).toBe('Z');
    expect(afterTurn?.action).toBe('bid');
    const afterKey = buildRobotExecutorKey(afterRelease);
    expect(afterKey).toBe('3:BIDDING:Z:0:0:0:e11');
    expect(afterKey).not.toBe(beforeKey);

    const decision = computeNetworkRobotBid(afterRelease, 'Z', afterTurn!.hand);
    expect(decision.call).toBeTruthy();
    expect(decision.call).not.toBe('Pas');
  });

  it('2. LiveBridgeTable triggert bot-driver opnieuw op snapshot, robotMeta.epoch en executorHands en wist oude in-flight ref', () => {
    const src = readFileSync('src/network/LiveBridgeTable.tsx', 'utf8');
    expect(src).toContain('snapshotVersion');
    expect(src).toContain('robotTurnExecutorKey');
    expect(src).toContain('robotTurnHandSignature');
    expect(src).toContain('lastRobotActionKeyRef.current = null;');
    expect(src).toContain("msg.code === 'NOT_ROBOT_EXECUTOR'");
  });
});
