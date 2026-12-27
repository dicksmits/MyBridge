import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createInitialLiveTableState, type LiveTableState } from '../src/network/liveTableState';
import {
  buildRobotActionKey,
  computeNetworkRobotBid,
  computeNetworkRobotPlay,
  formatEngineBodToNetworkCall,
  parseNetworkCallToEngineBod,
  parseNetworkCardToEngineKaart,
  resolveNetworkRobotTurn,
  NETWORK_ROBOT_DELAY_MS,
} from '../src/network/networkRobotExecutor';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang } from '../src/types/cards';

const TABLE_ID = 'table-439';

function createBaseRobotState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  return {
    ...createInitialLiveTableState(TABLE_ID),
    role: 'N',
    boardNo: 1,
    phase: 'BIDDING',
    dealer: 'N',
    turn: 'O',
    vulnerable: 'none',
    auction: [{ seat: 'N', call: 'Pas' }],
    trick: [],
    tricksWon: { NS: 0, EW: 0 },
    seats: [
      { seat: 'N', connected: true, name: 'Dick', isRobot: false },
      { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
      { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
      { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
    ],
    robotMeta: { executors: { O: 'N', W: 'Z' }, epoch: 1 },
    executorHands: {
      O: [
        '♠A', '♠H', '♠4', '♠3',
        '♥A', '♥V', '♥8', '♥2',
        '♦H', '♦9', '♦3',
        '♣6', '♣2',
      ],
    },
    ...overrides,
  };
}

describe('Sessie 439 — Automatische bot-executor op netwerktafels', () => {
  it('1. herkent wanneer de automatische robot-beurt mag triggeren en blokkeert ongeldige toestanden', () => {
    const biddingState = createBaseRobotState();
    const turn = resolveNetworkRobotTurn(biddingState);
    expect(turn).not.toBeNull();
    expect(turn?.robotSeat).toBe('O');
    expect(turn?.action).toBe('bid');
    expect(turn?.hand).toHaveLength(13);
    expect(turn?.actionKey).toBe('1:BIDDING:O:1:0');
    expect(buildRobotActionKey(biddingState)).toBe('1:BIDDING:O:1:0');
    expect(NETWORK_ROBOT_DELAY_MS).toBeGreaterThanOrEqual(500);
    expect(NETWORK_ROBOT_DELAY_MS).toBeLessThanOrEqual(700);

    // PAUSED of WAITING_FOR_PLAYERS blokkeert
    expect(resolveNetworkRobotTurn(createBaseRobotState({ phase: 'PAUSED' }))).toBeNull();
    expect(resolveNetworkRobotTurn(createBaseRobotState({ phase: 'WAITING_FOR_PLAYERS' }))).toBeNull();

    // Andermans robot (W wordt door Z bestuurd)
    expect(resolveNetworkRobotTurn(createBaseRobotState({ turn: 'W' }))).toBeNull();

    // Menselijke stoel (isRobot: false)
    expect(
      resolveNetworkRobotTurn(
        createBaseRobotState({
          seats: createBaseRobotState().seats.map((s) =>
            s.seat === 'O' ? { ...s, isRobot: false } : s
          ),
        })
      )
    ).toBeNull();

    // In PLAYING mag ook uit state.dummy gespeeld worden als de robot dummy is en dummy open ligt
    const dummyPlayState = createBaseRobotState({
      phase: 'PLAYING',
      declarer: 'W',
      dummySeat: 'O',
      turn: 'O',
      executorHands: {},
      dummy: ['♠H', '♥2'],
    });
    const dummyTurn = resolveNetworkRobotTurn(dummyPlayState);
    expect(dummyTurn).toEqual({
      robotSeat: 'O',
      action: 'play',
      hand: ['♠H', '♥2'],
      actionKey: '1:PLAYING:O:1:0',
    });
  });

  it('2. converteert netwerk-kaarten en -biedingen heen en weer zonder de originele kaartcode te verliezen', () => {
    expect(parseNetworkCardToEngineKaart('♠A')).toEqual({
      kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
      raw: '♠A',
    });
    expect(parseNetworkCardToEngineKaart('♥H')).toEqual({
      kaart: { kleur: Kleur.Harten, rang: Rang.Heer },
      raw: '♥H',
    });
    expect(parseNetworkCardToEngineKaart('♣V')).toEqual({
      kaart: { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      raw: '♣V',
    });
    expect(parseNetworkCardToEngineKaart('♦B')).toEqual({
      kaart: { kleur: Kleur.Ruiten, rang: Rang.Boer },
      raw: '♦B',
    });
    expect(parseNetworkCardToEngineKaart('ST')).toEqual({
      kaart: { kleur: Kleur.Schoppen, rang: Rang.Tien },
      raw: 'ST',
    });

    expect(parseNetworkCallToEngineBod('Pas', 'N')).toMatchObject({ type: BodType.Pas, speler: 'north' });
    expect(parseNetworkCallToEngineBod('Dbl', 'O')).toMatchObject({ type: BodType.Double, speler: 'east' });
    expect(parseNetworkCallToEngineBod('Rdbl', 'Z')).toMatchObject({ type: BodType.Redouble, speler: 'south' });
    expect(parseNetworkCallToEngineBod('1NT', 'W')).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      isSansAtout: true,
    });

    expect(formatEngineBodToNetworkCall({ type: BodType.Pas })).toBe('Pas');
    expect(formatEngineBodToNetworkCall({ type: BodType.Double })).toBe('Dbl');
    expect(formatEngineBodToNetworkCall({ type: BodType.Redouble })).toBe('Rdbl');
    expect(
      formatEngineBodToNetworkCall({ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout })
    ).toBe('1SA');
    expect(
      formatEngineBodToNetworkCall({ type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen })
    ).toBe('4♠');
  });

  it('3. kiest een geldig bod via de echte biddingEngine voor een sterke openinghand', () => {
    const state = createBaseRobotState();
    const hand = state.executorHands?.O ?? [];
    const decision = computeNetworkRobotBid(state, 'O', hand);
    expect(decision.call).toBeTruthy();
    expect(decision.call).not.toBe('Pas');
    expect(/^[1-7][♣♦♥♠]|^[1-7]SA$/.test(decision.call)).toBe(true);
  });

  it('4. kiest een legale kaart via de echte playPipeline en bekent kleur (Law 44)', async () => {
    const state = createBaseRobotState({
      phase: 'PLAYING',
      declarer: 'O',
      dummySeat: 'W',
      auction: [
        { seat: 'N', call: 'Pas' },
        { seat: 'O', call: '1SA' },
        { seat: 'Z', call: 'Pas' },
        { seat: 'W', call: 'Pas' },
        { seat: 'N', call: 'Pas' },
      ],
      trick: [{ seat: 'N', card: '♥A' }],
      executorHands: {
        O: ['♠A', '♥3', '♥V', '♣2'],
      },
    });
    const chosen = await computeNetworkRobotPlay(state, 'O', ['♠A', '♥3', '♥V', '♣2']);
    expect(['♥3', '♥V']).toContain(chosen);
  });

  it('5. LiveBridgeTable koppelt de automatische executor-timer met guard en cleanup', () => {
    const src = readFileSync('src/network/LiveBridgeTable.tsx', 'utf8');
    expect(src).toContain('resolveNetworkRobotTurn');
    expect(src).toContain('computeNetworkRobotBid');
    expect(src).toContain('computeNetworkRobotPlay');
    expect(src).toContain('lastRobotActionKeyRef');
    expect(src).toContain('clearTimeout');
  });
});
